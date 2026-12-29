import { Goo } from '../components/Goo';
import { DAY } from '../content/story';

/** One day in four jobs: what is asked, what he turns into for it, and what comes back. He crosses from side to side on the way down. */
export function HisDay() {
  return (
    <section className="day" id="day">
      <div className="say">
        <h2>It follows what you need.</h2>
        <p className="sub">Save a file in the morning, make a note, ask later, then shrink a photo. This is how one day with Keeply could go.</p>
      </div>
      {DAY.map(({ stop, hour, role, ask, does, gets }) => (
        <article key={stop} className="row" data-stop={stop}>
          <div className="room"><i className="wall" /><i className="spot" /></div>
          <div className="talk">
            <p className="said"><Goo dark most={40} /><span className="hidden">{hour}. You say: </span>{ask}</p>
            <h3>Then Keeply opens {role.word}.</h3>
            <p>{does}</p>
            <p><b>You get</b> {gets}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
