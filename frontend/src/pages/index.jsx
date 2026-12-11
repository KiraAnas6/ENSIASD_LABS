// TODO : INDEX PAGE
// DESCRIBE THE APP
// REDIRECT TO LOGIN PAGE IF NOT LOGGED IN
// SHOW CONTACT INFORMATION OF DEVS

import React from "react";

const index = () => {
  return (
    <div>
      <h1>Welcome to the App</h1>

      <p className="text-text text-sm">
        This is a simple reservation management app.
      </p>

      <button className="mt-6 bg-button text-button-txt text-sm px-5 py-3 rounded-lg">
        New Reservation
      </button>
    </div>
  );
};

export default index;
