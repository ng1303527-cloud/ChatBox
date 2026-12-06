 export const getSender=(users,currentUserId)=>{
    const userId=currentUserId || JSON.parse(localStorage.getItem('info'))._id;
    const user=users[0]._id===userId?users[1]:users[0];
    return user;
 }

 export const getUsersLeavingMe=(users)=>{
   const loggedUser=JSON.parse(localStorage.getItem('info'));
   const newArray=users.filter((data)=>data._id!==loggedUser._id);
   return newArray
 }

 export const isSender=(id,currentUserId)=>{
  const userId=currentUserId || JSON.parse(localStorage.getItem('info'))._id;
  return userId===id;
 }

 export const isSameUser=(messages,index)=>{

  if(index!==0&&messages[index].sender._id===messages[index-1].sender._id)
  return true;
  else
  return false;
 }