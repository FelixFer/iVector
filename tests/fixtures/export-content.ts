import * as approved from "../../src/data/content";
import { fixtureContent } from "./content";

export const mockedServices = process.env.CMS_UI_MOCK === "1";
export const exportContent = mockedServices ? fixtureContent() : approved;
