import { FaSearch } from "react-icons/fa";
import { isAllowed } from "../helpers/rbac";
import PopUp from "../components/PopUp";
import { useState } from "react";

// ADD CLASSROM FUNCTIONALITE
// FETCH ALL CLASSROMS

const Classroms = () => {
  const [hidden, setHidden] = useState(true);
  return (
    <div>
      <div className="flex gap-2 bg-button-txt w-full p-4 border-b border-b-heading/1 shadow-md">
        <div className="bg-heading/5 rounded-md flex gap-3 relative">
          <FaSearch className="block absolute left-2 top-1/2 -translate-y-1/2" />
          <input
            className="py-2 pl-8"
            type="search"
            placeholder="Enter Class Name..."
          />
        </div>
      </div>

      <section className="m-4 bg-button-txt rounded-md py-4 px-4">
        <h2>Classrooms</h2>
        {isAllowed("admin") && (
          <>
            <button
              onClick={() => setHidden(false)}
              className="cursor-pointer bg-button/20 py-2 px-4 rounded-md"
            >
              Add Class
            </button>
            <PopUp
              ishidden={hidden}
              onClose={() => setHidden(true)}
              onSuccess={(newClass) => {
                // Optional: update your classrooms list in state here
                console.log("Created:", newClass);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
};

export default Classroms;
