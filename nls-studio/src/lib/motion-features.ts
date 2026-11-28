// The animation engine, loaded after first paint (LazyMotion): keeps it out of the main bundle. domAnimation covers
// what the app uses (opacity/transform animations, exit animations); there are no layout animations.
import { domAnimation } from "motion/react"
export default domAnimation
