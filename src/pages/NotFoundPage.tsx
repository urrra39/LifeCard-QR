import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="card p-8 max-w-md mx-auto text-center mt-6">
      <h1 className="text-3xl font-bold">404</h1>
      <p className="mt-2 text-ink-500">{t('errors.generic')}</p>
      <Link to="/" className="btn-primary mt-6">
        ← {t('nav.home')}
      </Link>
    </div>
  );
}
