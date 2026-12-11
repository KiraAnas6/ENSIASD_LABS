// TODO : LOGIN PAGE
// FUNCTIONALITY : LOGIN PAGE
// SEND LOGIN REQUEST TO BACKEND WITH EMAIL AND PASSWORD
// IN SUCESS SHOW HOVER MESSAGE AND REDIRECT TO DASHBOARD
// IN FAILURE SHOW HOVER MESSAGE
import api from "../api";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { setToken } from "../helpers/tokenService";
const LOGIN_IMAGE = "/login.jpg";
import { APP_NAME, ICON_SITE } from "../constants";
const Login = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const handleSumbit = async (e) => {
    e.preventDefault();
    // TODO : SEND LOGIN REQUEST TO BACKEND WITH EMAIL AND PASSWORD
    // SEND DATA TO BACKEND VIA api.post("/login")
    try {

      const responde = await api.post("/auth/login", {
        email: e.target.email.value,
        password: e.target.password.value,
      });
      
      if (responde.status === 200) {
        // Handle successful login
        // redirect to dashboard or show success message
        console.log("Login successful");
        setToken(responde.data.token); // Assuming the token is in the response data
        console.log("Response:", responde.data);
        navigate("/classrooms");

      }
    } catch (e) {
      // Handle login error
      console.error("Login failed:", e);
    } finally {
      // Cleanup or final actions
    }


  };
  return (
    <div className="bg-heading text-button-txt h-screen flex">
      <aside className="w-1/2 relative max-md:hidden">
        <div className="absolute left-[10px] top-[10px]">
          <img src={ICON_SITE} alt="icon" width={50} />
        </div>
        <div className="absolute left-0 border-t border-t-1 border-t-button-txt bottom-0 py-4 px-10 w-full backdrop-blur-lg text-button-txt">
          Anas Ezzine , Ilyasse Falflaoui
        </div>
        <img
          className="w-full h-full object-cover"
          src={LOGIN_IMAGE}
          alt="login img"
        />
      </aside>
      <main className="md:w-1/2 relative flex flex-col gap-6  bg-button-txt/1 relative">
        <div className="md:hidden absolute inset-0 opacity-70">
          <img
            className="w-full h-full object-cover"
            src={LOGIN_IMAGE}
            alt=""
          />
        </div>
        <div className="relative backdrop-blur-sm h-full p-10">
          <span className="block abosolute left-[12px] top-[3px]">
            {APP_NAME}
          </span>
          <h1 className="text-5xl mb-4 mt-10">Welcome, log into your account</h1>
          <form className="" onSubmit={handleSumbit}>
            <div className="flex flex-col gap-2 mb-4">
              <label htmlFor="email" className="mb-2 text-txt">
                Enter Your Email
              </label>
              <input
                className="border rounded-full bg-button-txt/4 border-heading/20  py-4 px-6 focus:outline-none focus:ring-2 focus:ring-button focus:border-button"
                placeholder="Enter your email"
                type="email"
                id="email"
                name="email"
                required
              />
            </div>
            <div className="flex flex-col gap-2 mb-4">
              <label htmlFor="password" className="mb-2 text-txt">
                Enter Your Password
              </label>
              <input
                className="border rounded-full bg-button-txt/4 border-heading/20 py-4 px-6 focus:outline-none focus:ring-2 focus:ring-button focus:border-button"
                placeholder="Enter your password"
                type="password"
                id="password"
                name="password"
                required
              />
            </div>

            <button
              type="submit"
              className="bg-button text-button-txt 
            py-3 px-12 rounded-full hover:bg-button-txt 
            hover:text-button cursor-pointer transition-all duration-200"
            >
              Log In
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default Login;
