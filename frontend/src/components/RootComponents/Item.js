import React from 'react'
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import { NavLink } from 'react-router-dom';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import InfoIcon from '@mui/icons-material/Info';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import DnsOutlinedIcon from '@mui/icons-material/DnsOutlined';
const iconComponent=[<ForumOutlinedIcon/>,<SearchOutlinedIcon/>,<InfoIcon></InfoIcon>,<SettingsOutlinedIcon></SettingsOutlinedIcon>,<AdminPanelSettingsIcon/>,<DnsOutlinedIcon/>]
export default function Item({text,to,val,badge=0}) {
  return (
    <NavLink to={to} title={text} aria-label={text} style={(value)=>{return value.isActive?{backgroundColor:'#0147FF',color:'white'}:{}}} className='w-[80%] max-[1250px]:text-sm max-[1024px]:my-4 max-[1024px]:justify-center max-[1024px]:items-center max-[1024px]:py-[6%] transition-colors flex flex-row px-[6%] py-[3%] rounded-lg my-[10%] focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700'>
     {iconComponent[val]}
      <div className="ml-[12%] flex flex-1 items-center justify-between"><span className="max-[1024px]:hidden">{text}</span>{badge>0&&<span className="ml-2 rounded-full bg-red-600 px-2 text-xs text-white">{badge}</span>}</div>
    </NavLink>
  )
}


// className={value=>{return value.isActive?'bg-blue-700':''}