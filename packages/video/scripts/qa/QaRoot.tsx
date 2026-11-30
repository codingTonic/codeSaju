// 시각 확인용 루트: 실제 숏폼 컴포지션(RemotionRoot)에 확인용 정지 화면 두 개를 더한다. 서비스 번들에는 들어가지 않는다.
import { Still } from "remotion";
import { sampleProps } from "../../src/composition/sample-props.ts";
import { storySampleProps } from "../../src/composition/story/sample.ts";
import { RemotionRoot } from "../../src/remotion/Root.tsx";
import {
  CHARACTER_SHEET,
  CharacterSheet,
  ContactSheet,
  type ContactSheetProps,
  calculateContactSheet,
  calculateStoryContactSheet,
  contactSheetSize,
  StoryContactSheet,
  type StoryContactSheetProps,
} from "./sheets.tsx";

export const CONTACT_SHEET_ID = "ContactSheet";
export const CHARACTER_SHEET_ID = "CharacterSheet";
export const STORY_CONTACT_SHEET_ID = "StoryContactSheet";

const storyContactDefaults: StoryContactSheetProps = { video: storySampleProps };

const contactDefaults: ContactSheetProps = { video: sampleProps };

export function QaRoot() {
  return (
    <>
      <RemotionRoot />
      <Still
        id={CONTACT_SHEET_ID}
        component={ContactSheet}
        defaultProps={contactDefaults}
        calculateMetadata={calculateContactSheet}
        {...contactSheetSize(sampleProps.scenes.length)}
      />
      <Still id={CHARACTER_SHEET_ID} component={CharacterSheet} {...CHARACTER_SHEET} />
      <Still
        id={STORY_CONTACT_SHEET_ID}
        component={StoryContactSheet}
        defaultProps={storyContactDefaults}
        calculateMetadata={calculateStoryContactSheet}
        {...contactSheetSize(storySampleProps.scenes.length)}
      />
    </>
  );
}
