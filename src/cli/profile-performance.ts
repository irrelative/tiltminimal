import { contactProfile } from '../playtest/contact-profile';
import {
  heldFlipperPerformanceWorkloads,
  profilePhysics,
  profileRecording,
} from '../playtest/performance-profile';
console.log(
  JSON.stringify(
    {
      ...profilePhysics(),
      contacts: contactProfile(),
      recording: profileRecording(),
      heldFlippers: profilePhysics(200, heldFlipperPerformanceWorkloads),
    },
    null,
    2,
  ),
);
