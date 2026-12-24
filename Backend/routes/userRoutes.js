const express = require('express');
const { followUser, unfollowUser } = require('../controllers/followController');
const { getProfile, updateProfile, updateAvatar, getFollowers, getFollowing, searchUsers } = require('../controllers/userController');
const { getUsersPosts } = require('../controllers/postController');
const { requiredMediaUpload } = require('../middlewares/uploadMiddleware');
const { protect } = require('../middlewares/authMiddleware');
const validateSchema = require('../middlewares/validateSchema');
const { idParams } = require('../validators/postValidator');
const { updateProfileValidator } = require('../validators/userValidator');

const router = express.Router();

router.use(protect);

router.get('/search', searchUsers);
router.patch('/me', validateSchema(updateProfileValidator), updateProfile);
router.patch('/me/avatar', requiredMediaUpload, updateAvatar);

router.get('/:id', validateSchema(idParams, 'params'), getProfile);
router.get('/:id/posts', validateSchema(idParams, 'params'), getUsersPosts);
router.get('/:id/followers', validateSchema(idParams, 'params'), getFollowers);
router.get('/:id/following', validateSchema(idParams, 'params'), getFollowing);

router.post('/:id/follow', validateSchema(idParams, 'params'), followUser);
router.delete('/:id/unfollow', validateSchema(idParams, 'params'), unfollowUser);

module.exports = router;
