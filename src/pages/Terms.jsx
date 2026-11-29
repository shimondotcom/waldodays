import LegalPage from '@/components/LegalPage';
import { terms, EFFECTIVE_DATE } from '@/content/legal';

export default function Terms() {
  return <LegalPage {...terms} effectiveDate={EFFECTIVE_DATE} />;
}
