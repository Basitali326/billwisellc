/** Intro video shown directly below the home page hero. */
export default function IntroVideo() {
  return (
    <section className="relative py-16 sm:py-20">
      <div className="container-x">
        <video
          src="/intro.mp4"
          controls
          playsInline
          preload="metadata"
          className="mx-auto w-full max-w-5xl rounded-3xl bg-navy-950 shadow-xl ring-1 ring-mist-200"
        >
          Your browser does not support the video tag.
        </video>
      </div>
    </section>
  );
}
