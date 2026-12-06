import './input.css'
import {
  createBrowserRouter,
  RouterProvider,
} from "react-router-dom";
import Home from './pages/Home';
import Service from './pages/Service';
import Login,{action as LoginAction}from './pages/Login';
import Signup,{action as SignupAction} from './pages/Signup';
import HomeChat from './pages/HomeChat';
import Info from './pages/Info';
import Settings from './pages/Settings';
import NotFoundPage from './pages/404Page';

import Root,{loader as loadingAction} from './pages/Root';
import Search from './pages/Search';
import AdminPanel from './pages/AdminPanel';
import Servers from './pages/Servers';
import PublicProfile from './pages/PublicProfile';


const router = createBrowserRouter([
  {
    path: "/",
    element: <Home></Home>,
  },
  {
    path:'service',
    element:<Service></Service>
  },
  {
    path:'login',
    element:<Login></Login>,
    action:LoginAction
  },
  {
    path:'signup',
    element:<Signup></Signup>,
    action:SignupAction
  },
  {
    path:'home',
    id:'authenticated',
    element:<Root></Root>,
    loader:loadingAction,
    children:[
      {
        path:'message',
        element:<HomeChat></HomeChat>
      },
      {
        path:'dashboard',
        element:<Info></Info>
      },
      {
        path:"settings",
        element:<Settings></Settings>
      },
      {
        path:"search",
        element:<Search></Search>
      },
      {
        path:"admin",
        element:<AdminPanel></AdminPanel>
      },
      {
        path:"servers",
        element:<Servers></Servers>
      },
      {
        path:"profile/:userId",
        element:<PublicProfile></PublicProfile>
      }
    ]

  },
  {
    path:'*',
    element:<NotFoundPage></NotFoundPage>
  }
], {
  basename: new URL(process.env.PUBLIC_URL || '/', window.location.origin).pathname,
});
function App() {
  return (<RouterProvider router={router} />);
}

export default App;


///todo 
//messages not incoming when ad is showw
//responsiveness
//loading spinner
//