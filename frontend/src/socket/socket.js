import { io } from 'socket.io-client';
const URL =`${process.env.REACT_APP_SOCKET_URL}`;
export const socket = io(URL, { autoConnect: false });

export function connectSocket() {
  socket.auth = { token: localStorage.getItem('jwt') };
  if (!socket.connected) socket.connect();
}