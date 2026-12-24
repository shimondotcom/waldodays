import Location from './pages/Location';
import Dashboard from './pages/Dashboard';
import Connections from './pages/Connections';
import Updates from './pages/Updates';
import Home from './pages/Home';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import Unsubscribe from './pages/Unsubscribe';
import NotFound from './pages/NotFound';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Location": Location,
    "Updates": Updates,
    "Connections": Connections,
    "Home": Home,
    "Profile": Profile,
    "AdminDashboard": AdminDashboard,
    "Unsubscribe": Unsubscribe,
    "NotFound": NotFound,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};