import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { HTTP_AUTH_MODE } from '@/api/mode';
import { mockApi } from '@/api/mock';
import { useAsync } from '@/lib/useAsync';
import { Crest, GameArt } from './Art';
import { Icon } from './Icon';

// Editorial prototype content; replace independently with CMS/backend sources later.
const configuredVideo = import.meta.env.VITE_RAIL_YOUTUBE_ID ?? 'EGjiKT12JR8';
const videoId = /^[A-Za-z0-9_-]{11}$/.test(configuredVideo) ? configuredVideo : 'EGjiKT12JR8';
const videoTitle = import.meta.env.VITE_RAIL_VIDEO_TITLE ?? 'Portugal × Spain';
const videoCaption = import.meta.env.VITE_RAIL_VIDEO_CAPTION ?? 'FIFA · World Cup 2018 · Full-match replay';
export function DiscoveryRail() {
  const artId = useId().replace(/:/g, '');
  const [playing, setPlaying] = useState(false), [selected, setSelected] = useState(0);
  const { data } = useAsync(() => mockApi.casino.getGames(), []);
  const games = (data ?? []).slice(0, 3), game = games[selected] ?? games[0];
  return <section className="discovery-rail" aria-label="Discover sports, casino and offers">
    <div className="discovery-heading"><span>THE ENTERG EDIT</span><span>Demo collection</span></div>
    <article className="discover-card discover-sports">
      <div className="discover-pitch" aria-hidden="true"><div /><span /></div>
      <div className="discover-content">
        <div className="discover-eyebrow"><Icon name="football" size={15} /> SPORTS <span>01</span></div>
        <h2>Under the<br /><em>floodlights.</em></h2>
        <p>Big rivalries. Every angle of the game.</p>
        <div className="discover-rivals"><Crest name="Home" size={34} /><span>MATCHDAY SPOTLIGHT</span><Crest name="Away" size={34} /></div>
        <Link className="discover-link" to={HTTP_AUTH_MODE ? '/backend-sports' : '/sports'}>Explore sports <Icon name="chevronRight" size={16} /></Link>
      </div>
    </article>
    <article className="discover-card discover-casino">
      <div className="discover-content">
        <div className="discover-eyebrow"><Icon name="casino" size={15} /> CASINO <span>02</span></div>
        <div className="discover-casino-stage"><div><h2>After<br /><em>hours.</em></h2><p>A little theatre.<br />A new favourite.</p></div>
          {game ? <div className="discover-game-art"><GameArt game={{ ...game, id: `rail-${artId}-${game.id}` }} /></div> : <span className="discover-gem" aria-hidden="true">♦</span>}
        </div>
        {game && <><strong className="discover-game-name">{game.name}</strong><small>{game.provider} · Demo catalogue</small>
          <div className="discover-game-picker" aria-label="Featured games">{games.map((g, i) => <button key={g.id} aria-label={`Feature ${g.name}`} aria-pressed={selected === i} onClick={() => setSelected(i)}>{i + 1}</button>)}</div></>}
        <Link className="discover-link" to={game ? `/casino/play/${game.id}?demo=1` : '/casino'}>{game ? 'Try demo' : 'Explore casino'} <Icon name="chevronRight" size={16} /></Link>
      </div>
    </article>
    <article className="discover-card discover-live">
      <div className="discover-content"><div className="discover-eyebrow"><Icon name="live" size={15} /> LIVE BETTING <span>03</span></div>
        <h2>Front-row<br /><em>feeling.</em></h2><p>A classic match in the video lounge.</p></div>
      <div className="discover-video">
        {playing ? <iframe title={`${videoTitle} — ${videoCaption}`} src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <button className="discover-play" aria-label={`Play ${videoTitle} replay on YouTube`} onClick={() => setPlaying(true)}><span className="discover-video-lines" aria-hidden="true" /><span className="discover-play-icon" aria-hidden="true">▶</span><strong>{videoTitle}</strong><span>WATCH REPLAY</span></button>}
      </div>
      <div className="discover-content discover-video-footer"><span className="discover-replay">REPLAY · NOT LIVE</span><small>{videoCaption}</small>
        <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a><small>If playback is unavailable here, open the source.</small>
        <Link className="discover-link" to="/live">Explore live betting <Icon name="chevronRight" size={16} /></Link>
      </div>
    </article>
    <article className="discover-card discover-promotions">
      <div className="discover-content"><div className="discover-eyebrow"><Icon name="gift" size={15} /> PROMOTIONS <span>04</span></div>
        <div className="discover-ticket"><span>ENTERG / THE REWARDS EDIT</span><h2>Something<br /><em>extra.</em></h2><div className="discover-ticket-cut" /><p>Discover the rewards collection.</p><small>Demo offers · Eligibility and terms apply</small></div>
        <Link className="discover-link" to="/casino/rewards">View offers & terms <Icon name="chevronRight" size={16} /></Link>
      </div>
    </article>
  </section>;
}
