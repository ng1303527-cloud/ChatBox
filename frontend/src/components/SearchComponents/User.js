import React from 'react'
import { Avatar } from '@mui/material'
import { MotionAnimate } from 'react-motion-animate'
import { Link } from 'react-router-dom'

export default function User({values,accessChat}) {
    const accessChatHandler=()=>{
      accessChat(values)
    }

  return (
    <MotionAnimate reset={true}>  
    <div onClick={accessChatHandler} className='flex flex-row box-border cursor-pointer items-center mt-2 hover:bg-gray-100 py-1 px-1'>
        <Avatar referrerPolicy="no-referrer" alt="User-pic" sx={{width:48,height:48}} src={values.pic.startsWith('user')?`${process.env.REACT_APP_API_URL}/${values.pic}`:`${values.pic}`} />
        <div className='flex flex-col ml-2'>
            <div className='font-bold font-Roboto text-sm'>{values.name}</div>
            <div className="text-xs text-[#979797]">@{values.username || values.name}</div>
            <Link
              to={`/home/profile/${values._id}`}
              onClick={(event) => event.stopPropagation()}
              className="text-xs text-blue-700"
            >
              View profile
            </Link>
        </div>
    </div>
    </MotionAnimate>
  )
}
