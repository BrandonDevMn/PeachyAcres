-- Each character level gives 2 max health instead of 1, docs/design/player.md (PLAYER-13). Never edit this file once
-- applied; add a new migration instead. The levels players already have count too: 1 more for each above the first.

UPDATE `characters` SET `health_max` = `health_max` + (`level` - 1) WHERE `level` > 1;
