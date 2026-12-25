import { Component, type ReactNode } from 'react'

export function Problem({ text }: { text: string }) {
  return <main className="setup"><h1>dev/state.json</h1><p className="error" role="alert">{text}</p><p className="lede">Fix the file and save. This page updates by itself.</p></main>
}
/** Kept out of StatePreview.tsx: live reload remounts class components, which would close open dialogs on every save.
 *  Catches values the interface cannot draw, and tries again after the next save. */
export class Catch extends Component<{ setup: object; children: ReactNode }, { error: Error | null; setup: object }> {
  state = { error: null as Error | null, setup: this.props.setup }
  static getDerivedStateFromError(error: Error) { return { error } }
  static getDerivedStateFromProps(p: { setup: object }, s: { setup: object }) { return p.setup === s.setup ? null : { setup: p.setup, error: null } }
  render() { return this.state.error ? <Problem text={`The game could not be drawn from this state: ${this.state.error.message}`} /> : this.props.children }
}
