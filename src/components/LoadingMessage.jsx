export default function LoadingMessage({ children = 'Loading…' }) {
  return (
    <p className="loading" role="status">
      {children}
    </p>
  );
}
