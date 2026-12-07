// This will have configuration that we can use throughout the app
export const PAGE_SIZE = 12;
// NAV CONFIG
import {
  FaUsers,
  FaAddressBook,
  FaIntercom,
  FaFileInvoice,
  FaBox,
  FaUser,
} from "react-icons/fa6";
import { LuLayoutDashboard } from "react-icons/lu";
import { FaTasks } from "react-icons/fa";
export const navigationConfig = {
  admin: [
    {
      label: "Classrooms",
      icon: LuLayoutDashboard,
      destination: "/classrooms",
    },
    {
      label: "Reservations",
      icon: FaAddressBook,
      destination: "/reservations",
    },
    {
      label: "History",
      icon: FaIntercom,
      destination: "/history",
    },
    {
        label: "Teachers",
        icon: FaIntercom,
        destination: "/teachers",
    },
    {
      label: "Profile",
      icon: FaFileInvoice,
      destination: "/profile",
    },
  ],
  teacher: [
    {
      label: "Classrooms",
      icon: LuLayoutDashboard,
      destination: "/classrooms",
    },
    {
      label: "Reservations",
      icon: FaAddressBook,
      destination: "/reservations",
    },
    { label: "History", icon: FaIntercom, destination: "/history" },
    { label: "Profile", icon: FaFileInvoice, destination: "/profile" },
    { label: "Teachers", icon: FaIntercom, destination: "/teachers" },
  ],
};

export const ROLE_LABELS = {
  admin: "Admin",
  teacher: "Teacher",
};

export const ICON_SITE = "/logo.png";

export const NAV_LINKS = ["About", "Features", "FAQ", "Contact"];
import { FaBoxOpen } from "react-icons/fa6";
export const FEATURES_DATA = [
  {
    name: "Invoices",
    description:
      "Help you create professional invoices and export them in PDF or Excel at any time.",
    Icon: <FaFileInvoice className="text-[6rem] my-4 mx-auto" />,
    subname: "Finance",
    label: "finance",
  },
  {
    name: "Product Catalog",
    description:
      "Manage your inventory, track stock levels, and update pricing in real-time.",
    Icon: <FaBoxOpen className="text-[6rem] my-4 mx-auto" />,
    subname: "Inventory",
    label: "products",
  },
  {
    name: "Client CRM",
    description:
      "Store client contact details, interaction history, and document storage in one place.",
    Icon: <FaUsers className="text-[6rem] my-4 mx-auto" />,
    subname: "Relationships",
    label: "clients",
  },
  {
    name: "Task Management",
    description:
      "Assign responsibilities, set deadlines, and monitor team productivity effortlessly.",
    Icon: <FaTasks className="text-[6rem] my-4 mx-auto" />,
    subname: "Operations",
    label: "tasks",
  },
];

export const ABOUT_IMG = "/about.jpg";
