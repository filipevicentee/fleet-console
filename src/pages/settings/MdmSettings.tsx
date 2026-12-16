import { Download } from 'lucide-react'
import { Button } from '../../components/Button'
import GenericFormPage from '../../components/GenericFormPage'
import type { FieldDef } from '../../utils/fields'
import { notConnected, todo } from '../placeholder'

// Fleet: Integrations → MDM (free part). Apple Business, Entra, Android zero-touch, EULA and migration are Premium.
const appleFields: FieldDef[] = [
  {
    name: 'certificate', label: 'APNs certificate (.pem)', input: 'file', accept: '.pem', required: true, placeholder: 'No certificate chosen',
    help: 'Renew it every year with the same Apple Account, or every Mac has to turn MDM on again.',
  },
]

const windowsFields: FieldDef[] = [
  {
    name: 'mdm.windows_enabled_and_configured', label: 'Turn on Windows MDM', input: 'checkbox',
  },
]

// TODO: GET /api/latest/fleet/apns shows CN, organization, MDM server URL and renew date once Apple MDM is on,
// with "Renew certificate" and "Turn off MDM" (confirmed by typing the Fleet web address).
export default function MdmSettings() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-6 text-sm text-text-3">
        <span>Apple MDM, step 1: download the certificate signing request (CSR) to upload to Apple.</span>
        {/* TODO: GET /api/latest/fleet/mdm/apple/request_csr */}
        <Button variant="outlined" size="sm" icon={<Download />} onClick={todo}>
          Download CSR
        </Button>
      </div>
      <GenericFormPage title="Apple MDM, step 2: upload Apple's certificate" fields={appleFields} onSave={notConnected} saveLabel="Upload" />
      <GenericFormPage title="Windows MDM" fields={windowsFields} onSave={notConnected} />
    </>
  )
}
