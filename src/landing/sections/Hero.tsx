import { AskBar } from '../components/AskBar';
import { Knobs } from '../components/Knobs';
import { useJellico } from '../jellico/useJellico';

export function Hero() {
  const { broken } = useJellico();
  return (
    <section className="hero" id="be" data-stop="be">
      <div className="say">
        <h1>What do you want to do?</h1>
        <p className="sub">Save a file, turn it into a note, ask your notes later, or fix a PDF or image. For a bigger job, the tools split and work together.</p>
        {broken && <p>This browser can’t draw him. He needs WebGL 2, which any recent Chrome, Edge, Safari or Firefox has.</p>}
      </div>
      <div className="room"><i className="wall" /><i className="spot" /></div>
      <AskBar />
      <Knobs />
    </section>
  );
}
