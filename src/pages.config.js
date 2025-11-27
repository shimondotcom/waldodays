import Location from './pages/Location';
import Map from './pages/Map';
import Connections from './pages/Connections';
import Newsfeed from './pages/Newsfeed';
import Places from './pages/Places';
import Home from './pages/Home';
import Profile from './pages/Profile';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Location": Location,
    "Map": Map,
    "Connections": Connections,
    "Newsfeed": Newsfeed,
    "Places": Places,
    "Home": Home,
    "Profile": Profile,
}

export const pagesConfig = {
    mainPage: "Location",
    Pages: PAGES,
    Layout: __Layout,
};