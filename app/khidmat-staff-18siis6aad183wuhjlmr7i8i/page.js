import Home from "../page";

export const metadata = {
  title: "Khidmat Connect",
  robots: { index: false, follow: false },
};

export default function StaffAdminPage() {
  return <Home initialView="dashboard" />;
}
