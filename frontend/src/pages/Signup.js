import React from 'react'
import Main from '../components/SignupComponents/Main'
import { redirect } from 'react-router-dom'
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';


export default function Signup() {
  return (
    <>
      <ToastContainer
position="top-center"
autoClose={5000}
hideProgressBar={false}
newestOnTop={false}
closeOnClick
rtl={false}
pauseOnFocusLoss
draggable
pauseOnHover
theme="colored"
/>
    <Main></Main>
    </>
  )
}

const notify = (message) => {

  return toast.error(message, {
    position: "top-center",
    autoClose: 5000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
    progress: undefined,
    theme: "colored",
    });
};


export async function action({request})
{
  const data=await request.formData();
  const authData={
    username:data.get('username'),
    password:data.get('password'),
  }

  const apiUrl=process.env.REACT_APP_API_URL;
  if(!apiUrl)
  {
    notify('Sign up is unavailable because the backend API is not configured.')
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response=await fetch(`${apiUrl}/api/v1/users/signup`,{
      method:request.method,
      signal: controller.signal,
      headers:{
        'Content-type':'application/json'
      },
      body:JSON.stringify(authData)
    });

    const responseData=await response.json();

    if(responseData.status!=='success') {
      notify(responseData.message || 'Could not create account');
      return null;
    }
    localStorage.setItem('jwt',responseData.token);
    return redirect('/home/message');
  } catch (error) {
    notify(error.name === 'AbortError'
      ? 'The sign-up request timed out. Please try again.'
      : 'Could not reach the server. Please try again.');
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
