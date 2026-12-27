# Age rating answers

For the questionnaire in App Store Connect. Questions and results from Apple's definitions, checked December 24, 2026: https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/

**Result with these answers: 13+.** One answer alone causes it: Contests, "Frequent". With "Infrequent" there, Loot Boxes alone would make it 9+. With "Infrequent" and no Loot Boxes it would be 4+. Ratings in some countries can differ.

**Confirm** marks a judgment only the owner can make. The rest follows from what is in the game.

## In-app controls
| Question | Answer | Reason |
| --- | --- | --- |
| Parental Controls | No | The game has none of its own. |
| Age Assurance | Yes. **Confirm** | Before an account can be made, the app asks Apple's Declared Age Range, or the player's birth month and year. Apple names the Declared Age Range API as an example here. |

## Capabilities
| Question | Answer | Reason |
| --- | --- | --- |
| Unrestricted Web Access | No | The app only opens its own Privacy and Support pages. |
| User-Generated Content | Yes. **Confirm** | Nicknames are written by players and shown to everyone. It is a small amount, but Apple's rules on reporting and blocking are met for it, so the answers should match. Does not raise the rating. |
| Social Media | No | No feed, likes, comments or following. Friends only share a leaderboard, and both have to agree. **Confirm** |
| Social Media Disabled for Users Under 13 | No, if it is asked | There is no social media to turn off. |
| Messaging and Chat | No | Players can't write to each other. |
| Shared Location | No | Location is never used. |
| Advertising | No | No ads. |

## Mature themes
| Question | Answer | Reason |
| --- | --- | --- |
| Profanity or Crude Humor | None | Pepper is cheeky, never crude. Rude nicknames are filtered. |
| Horror/Fear Themes | None | |
| Alcohol, Tobacco, or Drug Use or References | None | None in the card scenes or album pictures. |
| Dating and Relationships | No | |

## Medical or wellness
| Question | Answer | Reason |
| --- | --- | --- |
| Medical or Treatment Information | None | |
| Health or Wellness Topics | No | |

## Sexuality or nudity
| Question | Answer | Reason |
| --- | --- | --- |
| Mature or Suggestive Themes | None | |
| Sexual Content or Nudity | None | |
| Graphic Sexual Content and Nudity | None | |

## Violence
| Question | Answer | Reason |
| --- | --- | --- |
| Cartoon or Fantasy Violence | None | A wrong guess costs a treat. Nobody gets hurt. |
| Realistic Violence | None | |
| Prolonged Graphic or Sadistic Realistic Violence | None | |
| Guns or Other Weapons | None | |

## Chance-based activities
| Question | Answer | Reason |
| --- | --- | --- |
| Gambling | No | No real money anywhere. |
| Simulated Gambling | None. **Confirm** | Nothing is bet or wagered. A chest always gives three cards for a fixed price in treats. |
| Contests | Frequent. **Confirm** | Apple means events where users compete for rankings. The daily and weekly leaderboards never stop, so "Frequent" is the careful reading. There are no prizes. |
| Loot Boxes | Yes. **Confirm** | Apple describes random items "for purchase". Chests are random but cost only treats earned by playing, so "No" can be argued. "Yes" is the careful answer, and the odds are shown in the game. |

## Also
- Do not choose Made for Kids.
- Accounts are for players of 13 and older. Younger players can play everything but get no account, no nickname and no invitation to sign up. **Confirm** with somebody who knows the law on children's data where the app will be sold.
- A later change to this rating, to the data the app collects, or the first purchase or ad can count as a "significant change" under the Texas law. Parents of players under 18 may then have to agree again. The app has no such step yet, so check before you release one.
- Answer again if chat, ads, purchases or player pictures are ever added.
