import React, { useEffect } from 'react'
import NavBar from '../components/HomeComponents/NavBar'
import Description from '../components/HomeComponents/Description'
import Service from './Service'
import { useState } from 'react'

import { useNavigate } from 'react-router-dom'
export default function Home() {

  const navigate=useNavigate();
  const [authCheckError,setAuthCheckError]=useState('');

  useEffect(()=>{
    let isCurrent = true;
    let timeoutId;
    let controller;

    const checkIfLoggedIn=async()=>{
      const apiUrl = process.env.REACT_APP_API_URL;
      if (!apiUrl) {
        setAuthCheckError('Sign-in and chat are unavailable because the backend API is not configured.');
        return;
      }

      const cookie=localStorage.getItem('jwt');
      if (!cookie) return;

      controller = new AbortController();
      timeoutId = window.setTimeout(() => controller.abort(), 8000);

      try {
        const response=await fetch(`${apiUrl}/api/v1/users/protect`,{
          method:'post',
          signal: controller.signal,
          headers:{
            'Content-type':'application/json',
            'Authorization':`Bearer ${cookie}`
          }
        });

        if (!response.ok) {
          if (response.status === 400 || response.status === 401) {
            localStorage.removeItem('jwt');
            localStorage.removeItem('info');
            return;
          }
          throw new Error(`Session check failed with HTTP ${response.status}`);
        }

        const data=await response.json();
        if (isCurrent && data.status==='success') {
          navigate('/home/message',{replace:true});
        }
      } catch (error) {
        console.error('Unable to check the current sign-in status.', error);
        if (isCurrent) {
          setAuthCheckError('Could not connect to the backend. You can still browse the public home page.');
        }
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    checkIfLoggedIn();
    return () => {
      isCurrent = false;
      if (timeoutId) window.clearTimeout(timeoutId);
      if (controller) controller.abort();
    };
  },[navigate]);

  return (
     <div>
      <div className='h-[100vh] px-40 py-5 max-[885px]:px-20 max-[653px]:px-14 bg-[#012478]'>
        <NavBar/>
        {authCheckError && <p role="alert" className="mt-4 rounded bg-red-800 px-4 py-2 text-white">{authCheckError}</p>}
        <Description></Description>
     </div>
     <Service></Service>
     </div>
  )
}
