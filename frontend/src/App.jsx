import { Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Browse from "./pages/Browse";
import ToolDetail from "./pages/ToolDetail";
import ListTool from "./pages/ListTool";
import EditTool from "./pages/EditTool";
import MyListings from "./pages/MyListings";
import Subscription from "./pages/Subscription";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import Wishlist from "./pages/Wishlist";

function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      {/* :uid and :token are placeholders; ResetPassword reads them with useParams */}
      <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />

      {/* Pages for logged-in members (each checks the token itself) */}
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/browse" element={<Browse />} />
      <Route path="/tools/new" element={<ListTool />} />
      <Route path="/tools/:id" element={<ToolDetail />} />
      <Route path="/tools/:id/edit" element={<EditTool />} />
      <Route path="/my-listings" element={<MyListings />} />
      <Route path="/subscription" element={<Subscription />} />
      <Route path="/cart" element={<Cart />} />
      <Route path="/wishlist" element={<Wishlist />} />
      {/* The SAME Orders component twice, told which side to show through the "as" prop */}
      <Route path="/orders" element={<Orders as="buyer" />} />
      <Route path="/orders/incoming" element={<Orders as="seller" />} />
    </Routes>
  );
}

export default App;