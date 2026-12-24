const express = require('express');
const { createPost, getMyPosts, getFollowingFeed, getFeed, getSinglePost, getRandomFeed, updatePost, deletePost, deleteAllPosts, getTrash, restorePost, permanentDeletePost } = require('../controllers/postController');
const { optionalMediaUpload } = require('../middlewares/uploadMiddleware');
const validateSchema = require('../middlewares/validateSchema');
const { createPostValidator, updatePostValidator, idParams } = require('../validators/postValidator');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { likePost, unlikePost } = require('../controllers/likeController');
const { resharePost, unresharePost } = require('../controllers/reshareController');
const { createComment, getComments, updateComment, deleteComment } = require('../controllers/commentController');
const { savePost, unsavePost, getSavedPosts } = require('../controllers/bookmarkController');
const { commentIdParams, commentBodyValidator } = require('../validators/commentValidator');

const router = express.Router();

router.use(protect); // every route needs a login user

router.post('/', optionalMediaUpload, validateSchema(createPostValidator), createPost);
router.get('/', getRandomFeed);
router.get('/latest', getFeed);

router.get('/following', getFollowingFeed);
router.get('/mine', getMyPosts);
router.get('/trash', getTrash);
router.get('/saved', getSavedPosts);
router.patch('/:id/restore', validateSchema(idParams, 'params'), restorePost);
router.delete('/:id/permanent', validateSchema(idParams, 'params'), permanentDeletePost);

router.get('/:id', validateSchema(idParams, 'params'), getSinglePost);
router.patch('/:id', validateSchema(idParams, 'params'), validateSchema(updatePostValidator), updatePost);
router.delete('/:id', validateSchema(idParams, 'params'), restrictTo('admin', 'user'), deletePost);
router.delete('/', deleteAllPosts);

// bookmarks
router.post('/:id/save', validateSchema(idParams, 'params'), savePost);
router.delete('/:id/save', validateSchema(idParams, 'params'), unsavePost);

//likes
router.post('/:id/like', validateSchema(idParams, 'params'), likePost);
router.delete('/:id/like', validateSchema(idParams, 'params'), unlikePost);

//reshare
router.post('/:id/reshare', validateSchema(idParams, 'params'), resharePost);
router.delete('/:id/reshare', validateSchema(idParams, 'params'), unresharePost);

//comments
router.post('/:id/comments', validateSchema(idParams, 'params'), validateSchema(commentBodyValidator), createComment);
router.get('/:id/comments', validateSchema(idParams, 'params'), getComments);
router.patch('/:id/comments/:commentId', validateSchema(commentIdParams, 'params'), validateSchema(commentBodyValidator), updateComment);
router.delete('/:id/comments/:commentId', validateSchema(commentIdParams, 'params'), deleteComment);

module.exports = router;