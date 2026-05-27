import Location from './pages/Location';
import Connections from './pages/Connections';
import Home from './pages/Home';
import Profile from './pages/Profile';
import AdminDashboard from './pages/AdminDashboard';
import Unsubscribe from './pages/Unsubscribe';
import NotFound from './pages/NotFound';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Location": Location,
    "Connections": Connections,
    "Home": Home,
    "Profile": Profile,
    "AdminDashboard": AdminDashboard,
    "Unsubscribe": Unsubscribe,
    "NotFound": NotFound,
}

export const pagesConfig = {
    mainPage: "Location",
    Pages: PAGES,
    Layout: __Layout,
};