import Location from './pages/Location';
import Map from './pages/Map';
import Connections from './pages/Connections';
import Newsfeed from './pages/Newsfeed';
import Home from './pages/Home';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import EnterInviteCode from './pages/EnterInviteCode';
import Unsubscribe from './pages/Unsubscribe';
import NotFound from './pages/NotFound';
import _404 from './pages/404';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Location": Location,
    "Map": Map,
    "Connections": Connections,
    "Newsfeed": Newsfeed,
    "Home": Home,
    "Profile": Profile,
    "AdminDashboard": AdminDashboard,
    "EnterInviteCode": EnterInviteCode,
    "Unsubscribe": Unsubscribe,
    "NotFound": NotFound,
    "404": _404,
}

export const pagesConfig = {
    mainPage: "Location",
    Pages: PAGES,
    Layout: __Layout,
};