import React, { useState } from 'react';
import Input from '../LoginComponents/Input';
import Square from '../LoginComponents/Square';
import { Link, useNavigation, useSubmit } from 'react-router-dom';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import { Button, Paper, Typography, IconButton } from '@mui/material';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import { toast } from 'react-toastify';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { FaArrowCircleLeft } from 'react-icons/fa';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';

const specialCharacterRegex = /[!@#$%^&*(),.?":{}|<>]/;
const numberRegex = /[0-9]/;
const uppercaseRegex = /[A-Z]/;

const PasswordRequirements = ({ password }) => (
  <div className='mt-2 rounded border border-gray-300 bg-gray-50 p-2'>
    <ul>
      <li style={{ color: password.length >= 8 && password.length <= 12 ? 'green' : 'red' }}>
        {password.length >= 8 && password.length <= 12 ? <CheckCircleIcon /> : <CancelIcon />} 8-12 characters
      </li>
      <li style={{ color: numberRegex.test(password) ? 'green' : 'red' }}>
        {numberRegex.test(password) ? <CheckCircleIcon /> : <CancelIcon />} At least one number
      </li>
      <li style={{ color: uppercaseRegex.test(password) ? 'green' : 'red' }}>
        {uppercaseRegex.test(password) ? <CheckCircleIcon /> : <CancelIcon />} At least one uppercase letter
      </li>
      <li style={{ color: specialCharacterRegex.test(password) ? 'green' : 'red' }}>
        {specialCharacterRegex.test(password) ? <CheckCircleIcon /> : <CancelIcon />} At least one special character
      </li>
    </ul>
  </div>
);

export default function Main() {
  const submit = useSubmit();
  const navigation = useNavigation();
  const [signupData, setSignupData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordRequirements, setShowPasswordRequirements] = useState(false);
  const submitting = navigation.state === 'submitting';

  function sendData(event) {
    event.preventDefault();
    setShowPasswordRequirements(true);

    const username = signupData.username.trim();
    if (!/^[a-zA-Z0-9_-]{3,30}$/.test(username)) {
      toast.error('Username must be 3-30 characters and use only letters, numbers, underscores, or hyphens.', {
        position: 'top-center',
        autoClose: 3000,
        theme: 'colored',
      });
      return;
    }

    const password = signupData.password;
    if (
      password.length < 8 ||
      password.length > 12 ||
      !numberRegex.test(password) ||
      !uppercaseRegex.test(password) ||
      !specialCharacterRegex.test(password)
    ) {
      toast.error('Please meet all password requirements.', {
        position: 'top-center',
        autoClose: 2500,
        theme: 'colored',
      });
      return;
    }

    submit({ username, password }, { method: 'post' });
  }

  const handleMouseDownPassword = (event) => event.preventDefault();

  return (
    <div className='flex flex-col items-center h-[100vh] w-[100vw] relative overflow-hidden px-2'>
      <Square />
      <Square isRight />
      <Paper className='z-20 w-full max-w-[370px] p-[2rem] my-auto' elevation={3}>
        <Link to='/'><FaArrowCircleLeft className='text-blue-600 cursor-pointer text-2xl' /></Link>
        <div className='font-Poppins text-3xl font-extrabold flex items-center flex-col'>
          <HowToRegIcon fontSize='large' color='primary' />
          <Typography variant='h5'>Sign Up</Typography>
        </div>
        <br />
        <hr />
        <form className='mt-6 relative' onSubmit={sendData}>
          <Input
            onSetData={setSignupData}
            name='username'
            text='Username'
            placeholder='Choose a username'
            type='text'
          />
          <div className='relative'>
            <Input
              onSetData={setSignupData}
              name='password'
              text='Password'
              autoComplete='new-password'
              type={showPassword ? 'text' : 'password'}
              placeholder='Password'
            />
            <IconButton
              aria-label='toggle password visibility'
              onClick={() => setShowPassword((value) => !value)}
              onMouseDown={handleMouseDownPassword}
              edge='end'
              style={{ position: 'absolute', right: '10px', top: '71%', transform: 'translateY(-50%)' }}
            >
              {showPassword ? <VisibilityOff /> : <Visibility />}
            </IconButton>
            {showPasswordRequirements && <PasswordRequirements password={signupData.password} />}
          </div>
          <div className='flex flex-row justify-center mt-8'>
            <Button type='submit' sx={{ padding: '.5rem 4rem' }} variant='contained' disabled={submitting}>
              {submitting ? (
                <Box sx={{ display: 'flex' }}>
                  <CircularProgress size={25} style={{ color: '#FFFFFF' }} />
                </Box>
              ) : 'SIGN UP'}
            </Button>
          </div>
          <Typography className='text-center py-3'>
            Already have an account? <Link className='text-blue-600' to='/login'>Log In</Link>
          </Typography>
        </form>
      </Paper>
    </div>
  );
}
