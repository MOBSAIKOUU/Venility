export default function LoadingMessage({ children = 'Loading your campus…' }) {
  return (
    <p className="loading" role="status">
      {children}
    </p>
  );
}
