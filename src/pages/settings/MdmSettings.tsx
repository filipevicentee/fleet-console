import { Download } from 'lucide-react'
import { downloadApnsCsr, patchConfig, uploadApnsCertificate } from '../../api/actions'
import { useApns } from '../../api/fleet'
import { Button } from '../../components/Button'
import { Facts } from '../../components/Detail'
import { runAction } from '../../utils/feedback'
import type { FieldDef, FormValues } from '../../utils/fields'
import { formatDate } from '../../utils/format'
import ConfigForm from './ConfigForm'
import { configPatch } from './configValues'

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

async function upload(v: FormValues) {
  if (v.certificate instanceof File) await uploadApnsCertificate(v.certificate)
}

export default function MdmSettings() {
  const apns = useApns()
  const cert = apns.data
  return (
    <>
      {cert && (
        <Facts
          title="Apple MDM is on"
          items={[
            ['Certificate', cert.common_name],
            ['Serial number', cert.serial_number],
            ['Issued by', cert.issuer],
            ['Renew by', formatDate(cert.renew_date)],
          ]}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-6 text-sm text-text-3">
        <span>{cert ? 'To renew' : 'Apple MDM, step 1'}: download the certificate signing request (CSR) to upload to Apple.</span>
        {/* Fleet has the request signed by fleetdm.com, so it needs the internet. */}
        <Button variant="outlined" size="sm" icon={<Download />} onClick={() => runAction(downloadApnsCsr)}>
          Download CSR
        </Button>
      </div>
      <ConfigForm title={cert ? "Renew: upload Apple's new certificate" : "Apple MDM, step 2: upload Apple's certificate"} fields={appleFields} onSave={upload} saveLabel="Upload" />
      <ConfigForm title="Windows MDM" fields={windowsFields} onSave={(v) => patchConfig(configPatch(v))} />
    </>
  )
}
