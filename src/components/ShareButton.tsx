import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { ManualCopyModal } from '@/components/CopyButton';
import { buildInviteShareMessage, shareInvite } from '@/lib/inviteShare';
import { t } from '@/i18n';

/** 초대 코드 공유 버튼. OS 공유 시트 → 실패 시 복사 → 수동 복사 모달 순으로 폴백한다. */
export function ShareButton({ rawCode, testID }: { rawCode: string; testID?: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const busy = useRef(false);
  const onPress = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await shareInvite(rawCode);
      if (r === 'copied') {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } else if (r === 'manual') {
        setManual(true);
      }
    } finally {
      busy.current = false;
    }
  };
  return (
    <>
      <Button label={copied ? t('settings.shareCopied') : t('settings.shareInvite')} icon={copied ? 'checkmark' : 'share-outline'} tone="ghost" onPress={onPress} testID={testID} />
      <ManualCopyModal visible={manual} text={buildInviteShareMessage(rawCode)} onClose={() => setManual(false)} />
    </>
  );
}
