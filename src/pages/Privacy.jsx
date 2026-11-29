import LegalPage from '@/components/LegalPage';
import { privacy, EFFECTIVE_DATE } from '@/content/legal';

export default function Privacy() {
  return <LegalPage {...privacy} effectiveDate={EFFECTIVE_DATE} />;
}
