import React from 'react';
import {Composition} from 'remotion';
import {Capa} from './Capa';
import {Corte} from './Corte';
import {DUR, FPS, H, W} from './tempo';

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Corte" component={Corte} durationInFrames={Math.floor(DUR * FPS)} fps={FPS} width={W} height={H} />
		<Composition id="Capa" component={Capa} durationInFrames={90} fps={FPS} width={W} height={H} />
	</>
);
