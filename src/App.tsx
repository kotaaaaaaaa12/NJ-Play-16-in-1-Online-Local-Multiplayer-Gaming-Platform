/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense } from 'react';
import MainGame from './pages/MainGame';
import { LoadingScreen } from './components/common/Layout/LoadingScreen';

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen message="Loading NJ Play..." minDurationMs={300} />}>
      <MainGame />
    </Suspense>
  );
}


