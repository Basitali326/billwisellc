/**
 * Intro video shown directly below the home page hero.
 * preload="none" + a small poster image: the 6 MB video only downloads when someone presses play.
 */
export default function IntroVideo() {
  return (
    <section className="relative py-16 sm:py-20" aria-label="Introduction video">
      <div className="container-x">
        <video
          src="/intro.mp4"
          poster="/intro-poster.webp"
          width={848}
          height={478}
          controls
          playsInline
          preload="none"
          title="Billwise LLC introduction video"
          aria-label="Billwise LLC introduction video"
          className="mx-auto h-auto w-full max-w-5xl rounded-3xl bg-navy-950 shadow-xl ring-1 ring-mist-200"
        >
          Your browser does not support the video tag.
        </video>
      </div>
    </section>
  );
}
