import React from 'react'
import { TextField } from '@mui/material'

export default function InputName({username,setUsername}) {

  const usernameHandler=(e)=>{
    setUsername(e.target.value);
  }

  return (
    <TextField
    value={username}
    onChange={usernameHandler}
    id="outlined-read-only-input"
    label="Username"
    style={{width:'40%'}}
  />
  )
}
