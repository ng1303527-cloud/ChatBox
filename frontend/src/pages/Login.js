import React from 'react'
import Main from '../components/LoginComponents/Main'
import { redirect } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';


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


export default function Login() {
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

export  async function action({request})
{

  const data=await request.formData();
  const authdata={
    username:data.get('username'),
    password:data.get('password'),
  }

  const apiUrl=process.env.REACT_APP_API_URL;
  if(!apiUrl)
  {
    notify('Login is unavailable because the backend API is not configured.')
    return null;
  }

  const response=await fetch(`${apiUrl}/api/v1/users/login`,{
    method:request.method,
    headers:{
      'Content-type':'application/json'
    },
    body:JSON.stringify(authdata)
  })

  const responseData=await response.json();

  if(responseData.status!=='success')
  {
    notify(responseData.message || 'Invalid username or password');
    return null;
  }

  localStorage.setItem('jwt',responseData.token);
  return redirect('/home/message')


} 