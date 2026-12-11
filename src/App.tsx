/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense } from 'react';
import MainGame from './pages/MainGame';
import { LoadingScreen } from './components/common/Layout/LoadingScreen';
import { useLanguage } from './lib/i18n';

export default function App() {
  const { t } = useLanguage();
  return (
    <Suspense fallback={<LoadingScreen message={t.common_loadingNjPlay} minDurationMs={300} />}>
      <MainGame />
    </Suspense>
  );
}


