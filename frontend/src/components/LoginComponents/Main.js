import React, { useState } from 'react';
import { Link, useNavigation, useSubmit } from 'react-router-dom';
import Input from './Input';
import Square from './Square';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { Button, Paper, Typography, IconButton } from '@mui/material';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { FaArrowCircleLeft } from 'react-icons/fa';
import { toast } from 'react-toastify';

export default function Main() {
  const submit = useSubmit();
  const navigation = useNavigation();
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const submitting = navigation.state === 'submitting';

  function submitData(event) {
    event.preventDefault();
    const username = loginData.username.trim();
    if (!username || !loginData.password) {
      toast.error('Please enter your username and password', {
        position: 'top-center',
        autoClose: 2500,
        theme: 'colored',
      });
      return;
    }

    submit({ username, password: loginData.password }, { method: 'post' });
  }

  const handleMouseDownPassword = (event) => event.preventDefault();

  return (
    <div className='flex flex-col items-center h-[100vh] w-[100vw] relative overflow-hidden px-2'>
      <Square />
      <Square isRight />
      <Paper className='z-20 w-full max-w-[370px] p-[2rem] my-auto' elevation={3}>
        <Link to='/'><FaArrowCircleLeft className='text-blue-600 cursor-pointer text-2xl' /></Link>
        <div className='font-Poppins text-3xl font-extrabold flex items-center flex-col'>
          <LockOpenIcon fontSize='large' color='primary' />
          <Typography variant='h5'>Log In</Typography>
        </div>
        <br />
        <hr />
        <form className='mt-6 relative' onSubmit={submitData}>
          <Input
            onSetData={setLoginData}
            name='username'
            text='Username'
            placeholder='Username'
            type='text'
          />
          <div className='relative'>
            <Input
              onSetData={setLoginData}
              name='password'
              text='Password'
              type={showPassword ? 'text' : 'password'}
              placeholder='Password'
            />
            <IconButton
              aria-label='toggle password visibility'
              onClick={() => setShowPassword((value) => !value)}
              onMouseDown={handleMouseDownPassword}
              edge='end'
              style={{ position: 'absolute', right: '10px', top: '70%', transform: 'translateY(-50%)' }}
            >
              {showPassword ? <Visibility /> : <VisibilityOff />}
            </IconButton>
          </div>
          <div className='flex flex-row justify-center mt-10'>
            <Button type='submit' sx={{ padding: '.5rem 4rem' }} variant='contained' disabled={submitting}>
              {submitting ? (
                <Box sx={{ display: 'flex' }}>
                  <CircularProgress size={25} style={{ color: '#FFFFFF' }} />
                </Box>
              ) : 'LOG IN'}
            </Button>
          </div>
          <Typography className='text-center py-3'>
            Don&apos;t have an account? <Link className='text-blue-600' to='/signup'>Sign Up</Link>
          </Typography>
        </form>
      </Paper>
    </div>
  );
}
