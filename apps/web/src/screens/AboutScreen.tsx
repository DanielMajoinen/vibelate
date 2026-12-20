import { Screen } from "@app/ui";

import { AppWordmark } from "../AppWordmark.js";

/** A dark-tone screen, to show the tab bar and document switching tone. */
export function AboutScreen() {
  return (
    <Screen wordmark={<AppWordmark />} title="About">
      <div className="mt-6 rounded-card bg-card p-5 text-card-foreground">
        <p className="text-[15px]">
          Built from the app template with the <span className="text-saffron">Saffron</span> theme.
        </p>
        <p className="mt-2 text-[13px] text-muted-foreground">
          Add it to your home screen to use it like an app.
        </p>
      </div>
    </Screen>
  );
}
