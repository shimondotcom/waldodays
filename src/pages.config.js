import Location from './pages/Location';
import Map from './pages/Map';
import Connections from './pages/Connections';
import Newsfeed from './pages/Newsfeed';
import Home from './pages/Home';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import Unsubscribe from './pages/Unsubscribe';
import NotFound from './pages/NotFound';
import _404 from './pages/404';
import PendingInvites from './pages/PendingInvites';
import Places from './pages/Places';
import UserProfile from './pages/UserProfile';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Location": Location,
    "Map": Map,
    "Connections": Connections,
    "Newsfeed": Newsfeed,
    "Home": Home,
    "Profile": Profile,
    "AdminDashboard": AdminDashboard,
    "Unsubscribe": Unsubscribe,
    "NotFound": NotFound,
    "404": _404,
    "PendingInvites": PendingInvites,
    "Places": Places,
    "UserProfile": UserProfile,
}

export const pagesConfig = {
    mainPage: "Location",
    Pages: PAGES,
    Layout: __Layout,
};