const router = require('express').Router();
const ctrl = require('../controllers/employeeController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');

router.get('/', ctrl.getAll);
router.get('/stats', ctrl.getStats);
router.get('/:id', ctrl.getOne);
router.post('/', authorize('superadmin','admin','hr'), uploadPhoto, ctrl.create);
router.put('/:id', authorize('superadmin','admin'), uploadPhoto, ctrl.update);
router.put('/:id/terminate', authorize('superadmin','admin'), ctrl.terminate);

// Employee self-service: update only own profile with a restricted set of fields
router.put('/:id/self-update', authenticate, uploadPhoto, ctrl.selfUpdate);

module.exports = router;
