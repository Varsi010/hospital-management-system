import { LinkButton } from '../../components/ui';

export default function NotFoundPage() {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <p className="text-5xl font-bold text-primary-600">404</p>
      <h1 className="mt-3 text-xl font-semibold">Page not found</h1>
      <p className="mt-1 text-sm text-slate-500">The page you are looking for does not exist or has moved.</p>
      <LinkButton to="/" className="mt-6">
        Back to dashboard
      </LinkButton>
    </div>
  );
}
