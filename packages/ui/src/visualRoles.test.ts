import { describe, expect, it } from "vitest";
import {
  visualRoleDescriptions,
  visualRoles,
  type VisualRole,
} from "./visualRoles";

describe("premium visual roles", () => {
  it("defines every semantic role with a clear use case", () => {
    const roles: readonly VisualRole[] = [
      "hero",
      "supporting",
      "groupedSection",
      "ledgerRow",
      "utilityControl",
    ];

    for (const role of roles) {
      expect(visualRoles[role]).toBeDefined();
      expect(visualRoleDescriptions[role].useCase.length).toBeGreaterThan(20);
    }
  });

  it("keeps hierarchy deliberate: hero strongest and ledger/utility flat", () => {
    expect(visualRoles.hero.elevation).toBe(2);
    expect(visualRoles.supporting.elevation).toBe(1);
    expect(visualRoles.groupedSection.elevation).toBe(0);
    expect(visualRoles.ledgerRow.elevation).toBe(0);
    expect(visualRoles.utilityControl.elevation).toBe(0);

    expect(visualRoles.hero.typography).toBe("hero");
    expect(visualRoles.supporting.typography).toBe("section");
    expect(visualRoles.groupedSection.typography).toBe("section");
    expect(visualRoles.ledgerRow.typography).toBe("ledger");
    expect(visualRoles.utilityControl.typography).toBe("utility");
  });

  it("uses tighter spacing for compact records and controls", () => {
    expect(visualRoles.hero.paddingHorizontal).toBe("xl");
    expect(visualRoles.supporting.paddingHorizontal).toBe("lg");
    expect(visualRoles.groupedSection.paddingHorizontal).toBe("md");
    expect(visualRoles.ledgerRow.paddingVertical).toBe("sm");
    expect(visualRoles.utilityControl.paddingVertical).toBe("sm");
  });
});
