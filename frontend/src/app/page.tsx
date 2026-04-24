import { redirect } from 'next/navigation';

export default function RootPage() {
  // Root redirects to the login page; middleware handles role-based routing after auth
  redirect('/login');
}
