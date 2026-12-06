import React from 'react'
import { Avatar } from '@mui/material'
import Badge from '../ChatComponents/util/Badge'
import { getSender } from '../../helper/Reusable'
import groupLogo from '../../assets/images/group.png'

function ChatBar({ data, select, isActive, currentUserId }) {
  const isGroupChat = data.isGroupChat;
  let user;
  if (isGroupChat) {
    user = { name: data.chatName }
  }
  else {
    user = getSender(data.users, currentUserId);
  }

  const latestMessage = data.latestMessage
    ? (data.latestMessage.content || (data.latestMessage.audio ? 'Voice note' : '')).slice(0, 35)
    : '';
  const dateObject = new Date(data.updatedAt);

  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={() => select(data)}
      className={`flex w-[96%] flex-row items-center justify-between rounded-md border-0 mx-[2%] my-[3%] px-[4%] py-3 text-left transition-colors hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700 ${isActive ? 'bg-gray-100' : 'bg-transparent'}`}
    >
      <div className='flex flex-row items-center'>
        <Avatar alt={`${user.name}'s profile picture`} referrerPolicy="no-referrer"
          style={{
            width: '48px', // Default width
            height: '48px', // Default height
          }}
          src={isGroupChat ? groupLogo : (user.pic?.startsWith('user') ? `${process.env.REACT_APP_API_URL}/${user.pic}` : user.pic)} />
        <div className='flex flex-col ml-2'>
          <div className='font-bold font-Roboto text-sm'>{user.name}</div>
          <div className="max-w-40 truncate text-xs text-[#979797]">{latestMessage}</div>
        </div>
      </div>
      <div className='flex flex-col items-end'>
        <div className='text-xs max-[800px]:hidden font-medium cursor-pointer text-[#979797]' >{`${String(dateObject.getHours() % 12 || 12).padStart(2, '0')}:${String(dateObject.getMinutes()).padStart(2, '0')} ${dateObject.getHours() >= 12 ? 'PM' : 'AM'}`}</div>
        <div className='mt-1'>
          {data.notify && <Badge>1</Badge>}
        </div>
      </div>
    </button>
  )
}

export default React.memo(ChatBar);
