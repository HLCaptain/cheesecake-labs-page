/** The landing's first section: who the studio is. src/dial/ sizes it and draws the field behind it. */
export default function Statement() {
  return (
    <section className="top" aria-labelledby="statement">
      <div className="jf"><canvas aria-hidden="true" /></div>
      <h1 className="statement" id="statement" tabIndex={-1}><span className="hl">A new app</span> <span className="hl">every week.</span></h1>
      <p className="intro">CheeseCake Labs designs and builds small apps for Android and iOS, each for one job.</p>
    </section>
  )
}
