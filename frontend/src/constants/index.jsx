// This will have configuration that we can use throughout the app
export const PAGE_SIZE = 12;
// NAV CONFIG
import {
  FaUsers,
  FaFileInvoice,
} from "react-icons/fa6";
import { FaTasks } from "react-icons/fa";
import {
  LuDoorOpen,
  LuCalendarCheck,
  LuHistory,
  LuUsers,
  LuUser,
} from "react-icons/lu";

export const navigationConfig = {
  admin: [
    {
      label: "Classrooms",
      icon: LuDoorOpen,
      destination: "/classrooms",
    },
    {
      label: "Reservations",
      icon: LuCalendarCheck,
      destination: "/reservations",
    },
    {
      label: "History",
      icon: LuHistory,
      destination: "/history",
    },
    {
      label: "Teachers",
      icon: LuUsers,
      destination: "/teachers",
    },
    {
      label: "Profile",
      icon: LuUser,
      destination: "/profile",
    },
  ],
  user: [
    {
      label: "Classrooms",
      icon: LuDoorOpen,
      destination: "/classrooms",
    },
    {
      label: "Reservations",
      icon: LuCalendarCheck,
      destination: "/reservations",
    },
    {
      label: "History",
      icon: LuHistory,
      destination: "/history",
    },
    {
      label: "Profile",
      icon: LuUser,
      destination: "/profile",
    },
    {
      label: "Teachers",
      icon: LuUsers,
      destination: "/teachers",
    },
  ],
};

export const ROLE_LABELS = {
  admin: "Admin",
  teacher: "Teacher",
};
export const APP_NAME = "ENSIASD LABS"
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
