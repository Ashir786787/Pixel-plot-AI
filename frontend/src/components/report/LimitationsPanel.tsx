import { Card, CardHeader } from '@/components/ui/Card'
import { IconShield } from '@/components/ui/icons'

const limitations = [
  'Screenshots cannot prove semantic accessibility such as screen-reader output or focus order.',
  'Interactive states (hover, focus, disabled, validation) are outside the captured frame.',
  'Contrast estimates are approximate; confirm with a WCAG contrast checker.',
  'Layout issues on other breakpoints require separate captures.',
  'AI findings may include false positives; a human reviewer should confirm before acting.',
]

export function LimitationsPanel() {
  return (
    <Card>
      <CardHeader
        title="Limitations & responsible use"
        subtitle="What this automated review cannot establish"
        action={<IconShield className="text-lg text-ink-faint" />}
      />
      <ul className="space-y-2.5 p-5">
        {limitations.map((item) => (
          <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-ink-soft">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-medium" />
            {item}
          </li>
        ))}
      </ul>
    </Card>
  )
}
